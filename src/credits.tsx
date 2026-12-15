// Attribution lines: what CC BY-SA 3.0 and the SCP Wiki's Licensing Guide ask for each page drawn on — title, authors,
// link — and the revision it was read at, with the time of that revision.
import type {SourceRecord} from '@dajiaohuang/orbcraft/content'
import {t, type Language} from './i18n'

const authorsOf = (s: SourceRecord) => Array.isArray(s.authors) ? s.authors.join(', ') : s.authors ?? ''

/** One page's credit, in a line of a list or inside another sentence: title with its link, authors, publisher, revision and licence. */
export function SourceCredit({source, language}: {source: SourceRecord; language: Language}) {
  const wiki = source.publisher === 'SCP Wiki'
  return (
    <>
      “{source.url ? <a href={source.url} rel="noopener">{source.title}</a> : source.title}”
      {source.authors && <> {t('by', language)} {authorsOf(source)}</>}
      {wiki ? <span className="muted small"> · SCP Wiki · {source.locator?.replace('revision', t('revision', language)).replace('last edited', t('edited', language))} · {source.license}</span>
        : <span className="muted small"> · {source.publisher ?? ''} {source.license ? `· ${source.license}` : ''}</span>}
    </>
  )
}

export const SourceLine = ({source, language}: {source: SourceRecord; language: Language}) =>
  <li className="source"><SourceCredit source={source} language={language} /></li>
