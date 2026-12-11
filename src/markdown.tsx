// The small Markdown the editors write in entry bodies: paragraphs, "- " lists, **bold**, *italic* and
// [links](/e/id or https://...). Everything else is shown as text; no HTML is interpreted.
import {Fragment, type ReactNode} from 'react'
import {onLink} from './router'

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0, match: RegExpExecArray | null, n = 0
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index))
    const k = `${key}-${n++}`
    if (match[1]) out.push(<strong key={k}>{match[1]}</strong>)
    else if (match[2]) out.push(<em key={k}>{match[2]}</em>)
    else {
      const href = match[4]
      const local = href.startsWith('/')
      if (local || /^https:\/\//.test(href)) out.push(<a key={k} href={href} onClick={local ? onLink : undefined} rel={local ? undefined : 'noopener'}>{match[3]}</a>)
      else out.push(match[3])
    }
    last = pattern.lastIndex
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({text}: {text: string}) {
  const blocks = text.split(/\n{2,}/).map(b => b.trim()).filter(Boolean)
  return <>{blocks.map((block, i) => {
    const lines = block.split('\n')
    if (lines.every(l => /^\s*[-*] /.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ''), `${i}-${j}`)}</li>)}</ul>
    if (/^#{1,4} /.test(block)) return <h3 key={i}>{inline(block.replace(/^#+ /, ''), String(i))}</h3>
    return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</Fragment>)}</p>
  })}</>
}
