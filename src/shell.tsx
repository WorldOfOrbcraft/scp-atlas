// The page shell: header, navigation, language switch, search and the notice every page carries. Each page is its
// own chunk; the map page is the home page.
import {lazy, useEffect} from 'react'
import {t, type Language} from './i18n'
import {LanguageToggle, Link, SiteShell, useLanguage, usePath, useSearchParams, setSearchParams, type LanguageOption} from '@dajiaohuang/orbcraft/react/shell'
import {StateMessage} from '@dajiaohuang/orbcraft/react/ui'
import {SearchBox} from './search'

const MapPage = lazy(() => import('./pages/MapPage'))
const ListPage = lazy(() => import('./pages/ListPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const LedgerPage = lazy(() => import('./pages/LedgerPage'))
const CreditsPage = lazy(() => import('./pages/CreditsPage'))

const languages: readonly LanguageOption<Language>[] = [{id: 'zh', label: '中文', lang: 'zh-Hans'}, {id: 'en', label: 'EN', name: 'English'}]

export function Shell() {
  const [language, setLanguage] = useLanguage({languages, storageKey: 'scp-atlas:lang', initial: 'en'})
  const path = usePath()
  const requested = useSearchParams().get('lang')
  const activeLanguage = requested === 'en' || requested === 'zh' ? requested : language
  useEffect(() => { document.documentElement.lang = activeLanguage === 'zh' ? 'zh-Hans' : 'en' }, [activeLanguage, language])
  const switchTo = (next: Language) => {
    setLanguage(next)
    setSearchParams({lang: null}, {replace: true, scroll: false})
  }
  const nav: [string, Parameters<typeof t>[0]][] = [['/', 'map'], ['/facilities', 'facilities'], ['/entries', 'entries'], ['/ledger', 'ledger'], ['/credits', 'credits']]
  let page
  if (path === '/' || path === '') page = <MapPage language={activeLanguage} />
  else if (path === '/facilities') page = <ListPage language={activeLanguage} kind="facility" />
  else if (path === '/entries') page = <ListPage language={activeLanguage} kind="entries" />
  else if (path === '/ledger') page = <LedgerPage language={activeLanguage} />
  else if (path === '/credits') page = <CreditsPage language={activeLanguage} />
  else if (path.startsWith('/e/')) page = <EntryPage language={activeLanguage} id={decodeURIComponent(path.slice(3))} />
  else page = <StateMessage kind="empty">{t('notFound', activeLanguage)}</StateMessage>
  return <SiteShell
    brand={<><strong>{t('title', activeLanguage)}</strong><span className="unofficial">{activeLanguage === 'zh' ? '非官方' : 'unofficial'}</span></>}
    nav={nav.map(([to, key]) => ({to, label: t(key, activeLanguage)}))}
    search={<SearchBox language={activeLanguage} />}
    language={<LanguageToggle languages={languages} value={activeLanguage} onChange={switchTo} />}
    layout={path === '/' ? 'map' : 'page'}
    labels={{skip: activeLanguage === 'zh' ? '跳到正文' : 'Skip to content', navigation: activeLanguage === 'zh' ? '主导航' : 'Main', loading: t('loading', activeLanguage)}}
    notice={<>{t('notice', activeLanguage)} <Link to="/credits">{t('credits', activeLanguage)}</Link></>}
  >{page}</SiteShell>
}
