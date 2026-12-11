// History-API routing: paths are /, /facilities, /entries, /ledger, /credits and /e/<id>.
import {useEffect, useState} from 'react'

export function navigate(path: string) {
  if (path === location.pathname + location.search) return
  history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
  scrollTo(0, 0)
}
export function usePath(): string {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const update = () => setPath(location.pathname)
    addEventListener('popstate', update)
    return () => removeEventListener('popstate', update)
  }, [])
  return path
}
/** Follows a same-origin link without reloading the page. */
export function onLink(event: React.MouseEvent<HTMLAnchorElement>) {
  const a = event.currentTarget
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || a.target || a.origin !== location.origin) return
  event.preventDefault()
  navigate(a.pathname + a.search)
}
