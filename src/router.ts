import {navigate} from '@dajiaohuang/orbcraft/react/shell'
export {navigate}

export function onLink(event: React.MouseEvent<HTMLAnchorElement>) {
  const a = event.currentTarget
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || a.target || a.origin !== location.origin) return
  event.preventDefault()
  navigate(a.pathname + a.search + a.hash)
}
