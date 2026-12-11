// One entry: a facility, an anomaly, a group or an incident. Every entry shows what it is based on (attribution as
// CC BY-SA asks), and an incident shows its evidence: each statement with the page that makes it and how it bears on
// the account (supports, contradicts, context).
import {indexClaims, indexEntities, relationsOf, tallyLinks, type ContentEntity, type ContentEvent, type ContentPack, type SourceRecord} from '@dajiaohuang/orbcraft/content'
import {SourceLine} from '../credits'
import {loadFilled, loadOutline, useAsync} from '../data/load'
import {PRODUCER, world} from '../data/world'
import {t, tx, type Language} from '../i18n'
import {Markdown} from '../markdown'
import {onLink} from '../router'
import {idOfRef} from '../search'

const PRECISION: Record<string, {en: string; zh: string}> = {
  site: {en: 'the named site', zh: '具体地点'}, city: {en: 'city', zh: '城市'}, county: {en: 'county or district', zh: '县/区'},
  region: {en: 'state, province or region', zh: '州/省/地区'}, country: {en: 'country', zh: '国家'}, sea: {en: 'sea or coast', zh: '海域/近岸'},
}
export const yearsOf = (time: ContentEvent['time']) => ({from: 1950 - time.older, to: 1950 - time.younger})
export function formatYears(time: ContentEvent['time']): string {
  const {from, to} = yearsOf(time)
  return from === to ? String(from) : `${from}–${to}`
}

async function load(id: string) {
  const outline = await loadOutline()
  const entity = outline.entities?.find(e => e.id === id)
  const event = outline.events?.find(e => e.id === id)
  const ref = entity?.ref ?? event?.ref
  if (!ref) return null
  const pack = await loadFilled([ref])
  return {pack, outline, entity: pack.entities?.find(e => e.ref === ref), event: pack.events?.find(e => e.ref === ref)}
}

function sourcesOf(pack: ContentPack, claimIds: readonly string[]): SourceRecord[] {
  const {claims, sources} = indexClaims(pack.claims, pack.sources)
  const seen = new Set<string>(), out: SourceRecord[] = []
  for (const id of claimIds) for (const link of claims.get(id)?.links ?? []) {
    const source = sources.get(link.sourceId)
    if (source && !seen.has(source.id)) {seen.add(source.id); out.push(source)}
  }
  return out
}

const typeLabel = (type: string, language: Language) => tx(world.registry.entityTypes.get(type)?.label, language) || type
const entryHref = (ref: string) => `/e/${encodeURIComponent(idOfRef(ref))}`

export default function EntryPage({id, language}: {id: string; language: Language}) {
  const {value, error} = useAsync(() => load(id), [id])
  if (error) return <p className="empty">{String(error)}</p>
  if (value === undefined) return <p className="empty">{t('loading', language)}</p>
  if (value === null || (!value.entity && !value.event)) return <p className="empty">{t('notFound', language)}</p>
  document.title = `${tx(value.entity?.name ?? value.event!.title, language)} · ${t('title', language)}`
  return value.entity ? <EntityView entity={value.entity} pack={value.pack} outline={value.outline} language={language} />
    : <EventView event={value.event!} pack={value.pack} outline={value.outline} language={language} />
}

function NameOf({ref, outline, language}: {ref: string; outline: ContentPack; language: Language}) {
  const e = outline.entities?.find(x => x.ref === ref)
  return <a href={entryHref(ref)} onClick={onLink}>{e ? tx(e.name, language) : idOfRef(ref)}</a>
}

function EntityView({entity, pack, outline, language}: {entity: ContentEntity; pack: ContentPack; outline: ContentPack; language: Language}) {
  const a = entity.attributes ?? {}
  const index = indexEntities(outline.entities ?? [], [...(outline.relations ?? []), ...(pack.relations ?? [])].filter((r, i, all) => all.findIndex(x => x.id === r.id) === i))
  const related = relationsOf(index, entity.ref, world.registry)
  const holds = (a.holds as string[] | undefined) ?? []
  const stated = typeof a.stated === 'string' ? [a.stated] : (a.stated as string[] | undefined) ?? []
  const notes = (a.notes as {en: string; zh?: string}[] | undefined) ?? []
  const events = (outline.events ?? []).filter(ev => ev.participants?.some(p => p.ref === entity.ref))
  const wiki = sourcesOf(pack, entity.claims).filter(s => s.publisher === 'SCP Wiki')
  return (
    <article className="entry">
      <p className="badges"><span className="badge fiction">{t('fiction', language)}</span><span className="badge">{typeLabel(entity.type, language)}</span>
        {typeof a.objectClass === 'string' && <span className="badge">{t('objectClass', language)}: {a.objectClass}</span>}</p>
      <h1>{tx(entity.name, language)}</h1>
      {entity.summary && <p className="lede">{tx(entity.summary, language)}</p>}
      {entity.body && <div className="body"><Markdown text={tx(entity.body, language)} /></div>}
      {(stated.length > 0 || entity.places?.length) && (
        <section>
          <h2>{t('where', language)}</h2>
          <dl className="facts">
            {stated.map((s, i) => <div key={i}><dt>{t('located', language)}</dt><dd>“{s}”</dd></div>)}
            {entity.places?.map((p, i) => <div key={`p${i}`}><dt>{language === 'zh' ? '地图位置' : 'On the map'}</dt><dd>{tx(p.label, language)} · {p.position[1].toFixed(2)}°, {p.position[0].toFixed(2)}°
              {p.placement?.precision && PRECISION[p.placement.precision] && <span className="muted small"> · {t('placement', language)}: {PRECISION[p.placement.precision][language]}</span>}</dd></div>)}
            {!entity.places?.length && <div><dt /><dd className="muted">{t('redacted', language)}</dd></div>}
          </dl>
        </section>
      )}
      {holds.length > 0 && (
        <section><h2>{t('holds', language)}</h2>
          <p className="chips">{holds.map(slug => {
            const known = outline.entities?.find(e => e.id === slug)
            return known ? <a key={slug} className="chip" href={entryHref(known.ref)} onClick={onLink}>{tx(known.name, language)}</a>
              : <a key={slug} className="chip external" href={`https://scp-wiki.wikidot.com/${slug}`} rel="noopener">{slug.toUpperCase()}</a>
          })}</p></section>
      )}
      {(related.length > 0 || events.length > 0) && (
        <section><h2>{t('related', language)}</h2>
          <ul className="plain">
            {related.map(r => <li key={r.relation.id}><span className="muted">{tx(r.label, language) || r.type}</span> <NameOf ref={r.other} outline={outline} language={language} /></li>)}
            {events.map(ev => <li key={ev.ref}><span className="muted">{t('ledger', language)}</span> <a href={entryHref(ev.ref)} onClick={onLink}>{tx(ev.title, language)}</a> ({formatYears(ev.time)})</li>)}
          </ul></section>
      )}
      {notes.length > 0 && <section><h2>{t('notes', language)}</h2><ul className="plain">{notes.map((n, i) => <li key={i}>{tx(n, language)}</li>)}</ul></section>}
      <Attribution sources={wiki} language={language} />
    </article>
  )
}

function EventView({event, pack, outline, language}: {event: ContentEvent; pack: ContentPack; outline: ContentPack; language: Language}) {
  const {claims} = indexClaims(pack.claims, pack.sources)
  const sources = new Map(pack.sources.map(s => [s.id, s]))
  const evidence = event.claims.map(id => claims.get(id)).filter(c => c !== undefined)
  const tally = tallyLinks(evidence.flatMap(c => c.links))
  return (
    <article className="entry">
      <p className="badges"><span className="badge fiction">{t('fiction', language)}</span><span className="badge">{tx(world.registry.eventKinds.get(event.kind)?.label, language)}</span></p>
      <h1>{tx(event.title, language)}</h1>
      {event.summary && <p className="lede">{tx(event.summary, language)}</p>}
      <dl className="facts">
        <div><dt>{t('when', language)}</dt><dd>{formatYears(event.time)} <span className="muted small">({language === 'zh' ? '故事内纪年' : 'in-story date'})</span></dd></div>
        {event.footprint?.type === 'Point' && <div><dt>{t('where', language)}</dt><dd>{event.footprint.coordinates[1].toFixed(2)}°, {event.footprint.coordinates[0].toFixed(2)}°</dd></div>}
        {!!event.participants?.length && <div><dt>{language === 'zh' ? '涉及' : 'Involves'}</dt><dd>{event.participants.map((p, i) => <span key={p.ref}>{i > 0 && ' · '}<NameOf ref={p.ref} outline={outline} language={language} /> <span className="muted small">({tx(world.registry.roles.get(p.role)?.label, language) || p.role})</span></span>)}</dd></div>}
      </dl>
      <section>
        <h2>{t('evidence', language)} <span className="muted small">{t('supports', language)} {tally.supports} · {t('contradicts', language)} {tally.contradicts} · {t('contextualizes', language)} {tally.contextualizes} · {tally.sources} {language === 'zh' ? '个来源' : 'sources'}</span></h2>
        <ol className="evidence">
          {evidence.map(claim => (
            <li key={claim.id}>
              <p>{tx(claim.statement, language)}</p>
              <p className="muted small">{t('confidence', language)}: {claim.confidence} · {claim.links.map(link => {
                const s = sources.get(link.sourceId)
                return <span key={link.sourceId}><span className={`relation ${link.relation}`}>{t(link.relation, language)}</span> {s?.url ? <a href={s.url} rel="noopener">{s.title}</a> : link.sourceId}</span>
              })}</p>
            </li>
          ))}
        </ol>
      </section>
      <Attribution sources={sourcesOf(pack, event.claims).filter(s => s.publisher === 'SCP Wiki')} language={language} />
    </article>
  )
}

function Attribution({sources, language}: {sources: SourceRecord[]; language: Language}) {
  return (
    <section className="attribution">
      <h2>{t('sources', language)}</h2>
      <ul className="plain">{sources.map(s => <SourceLine key={s.id} source={s} language={language} />)}</ul>
      <p className="muted small">{language === 'zh'
        ? `本条目由本站用自己的话概述，衍生自上列 SCP Wiki 页面，以 CC BY-SA 3.0 授权。生产者：${PRODUCER}。`
        : `This entry is a summary in the site's own words, derived from the SCP Wiki page(s) above, and is licensed CC BY-SA 3.0.`}</p>
    </section>
  )
}
