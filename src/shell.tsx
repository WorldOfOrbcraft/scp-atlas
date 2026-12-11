// The page shell: header, navigation, language switch, search and the notice every page carries. Each page is its
// own chunk; the map page is the home page.
import {lazy, Suspense, useState} from 'react'
import {initialLanguage, keepLanguage, t, type Language} from './i18n'
import {onLink, usePath} from './router'
import {SearchBox} from './search'

const MapPage = lazy(() => import('./pages/MapPage'))
const ListPage = lazy(() => import('./pages/ListPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const LedgerPage = lazy(() => import('./pages/LedgerPage'))
const CreditsPage = lazy(() => import('./pages/CreditsPage'))

export function Shell() {
  const [language, setLanguage] = useState<Language>(initialLanguage)
  const path = usePath()
  const switchTo = (next: Language) => {setLanguage(next); keepLanguage(next); document.documentElement.lang = next === 'zh' ? 'zh-Hans' : 'en'}
  document.documentElement.lang = language === 'zh' ? 'zh-Hans' : 'en'
  const nav: [string, Parameters<typeof t>[0]][] = [['/', 'map'], ['/facilities', 'facilities'], ['/entries', 'entries'], ['/ledger', 'ledger'], ['/credits', 'credits']]
  let page
  if (path === '/' || path === '') page = <MapPage language={language} />
  else if (path === '/facilities') page = <ListPage language={language} kind="facility" />
  else if (path === '/entries') page = <ListPage language={language} kind="entries" />
  else if (path === '/ledger') page = <LedgerPage language={language} />
  else if (path === '/credits') page = <CreditsPage language={language} />
  else if (path.startsWith('/e/')) page = <EntryPage language={language} id={decodeURIComponent(path.slice(3))} />
  else page = <p className="empty">{t('notFound', language)}</p>
  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="/" onClick={onLink}>
          <strong>{t('title', language)}</strong>
          <span className="unofficial">{language === 'zh' ? '非官方' : 'unofficial'}</span>
        </a>
        <nav>
          {nav.map(([href, key]) => <a key={href} href={href} onClick={onLink} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}>{t(key, language)}</a>)}
        </nav>
        <SearchBox language={language} />
        <div className="lang" role="group" aria-label="Language">
          <button aria-pressed={language === 'zh'} onClick={() => switchTo('zh')}>中文</button>
          <button aria-pressed={language === 'en'} onClick={() => switchTo('en')}>EN</button>
        </div>
      </header>
      <main className={path === '/' ? 'main map-main' : 'main'}>
        <Suspense fallback={<p className="empty">{t('loading', language)}</p>}>{page}</Suspense>
      </main>
      <footer className="notice">
        {t('notice', language)}{' '}
        <a href="/credits" onClick={onLink}>{t('credits', language)}</a>
      </footer>
    </div>
  )
}
