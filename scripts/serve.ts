// Serves dist/ the way vercel.json does: page paths fall back to index.html, /assets and /content scripts, styles and
// JSON come from <dir>-br with Content-Encoding: br when the client accepts Brotli (else from <dir>-identity), and the
// cache headers match. For the smoke test and local measurements; `bun scripts/serve.ts [port]`.
import {existsSync, statSync} from 'node:fs'
import {join, normalize} from 'node:path'

const DIST = join(import.meta.dir, '..', 'dist')
const TYPES: Record<string, string> = {js: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html; charset=utf-8', bin: 'application/octet-stream', svg: 'image/svg+xml'}
const PAGES = [/^\/$/, /^\/facilities$/, /^\/entries$/, /^\/ledger$/, /^\/credits$/, /^\/e\/[^/]+$/]

export function serve(port: number) {
  return Bun.serve({
    port, hostname: '127.0.0.1',
    fetch(request) {
      const url = new URL(request.url)
      let path = decodeURIComponent(url.pathname)
      const headers: Record<string, string> = {'X-Content-Type-Options': 'nosniff'}
      if (PAGES.some(p => p.test(path)) || path === '/index.html') {
        headers['Content-Type'] = TYPES.html; headers['Cache-Control'] = 'no-cache'
        return new Response(Bun.file(join(DIST, 'index.html')), {headers})
      }
      const m = /^\/(assets|content)\/(.+\.(js|css|json))$/.exec(path)
      if (m) {
        const br = /(^|[\s,])br(\s*;\s*q=(?!0(\.0*)?\b)[\d.]+)?(\s*(,|$))/.test(request.headers.get('accept-encoding') ?? '')
        path = `/${m[1]}-${br ? 'br' : 'identity'}/${m[2]}`
        headers.Vary = 'Accept-Encoding'
        if (br) headers['Content-Encoding'] = 'br'
      }
      if (/^\/(assets|content)/.test(url.pathname)) headers['Cache-Control'] = 'public, max-age=31536000, immutable'
      const file = normalize(join(DIST, path))
      if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) return new Response('not found', {status: 404})
      headers['Content-Type'] = TYPES[file.split('.').pop()!] ?? 'application/octet-stream'
      return new Response(Bun.file(file), {headers})
    },
  })
}

if (import.meta.main) {
  const server = serve(Number(process.argv[2] ?? 4317))
  console.log(`serving dist on http://127.0.0.1:${server.port}`)
}
