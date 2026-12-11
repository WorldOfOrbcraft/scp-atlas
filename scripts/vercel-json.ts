// Writes vercel.json (committed: Vercel reads it before building). Scripts, styles and JSON under /assets and
// /content are served at Brotli quality 11 from what scripts/postbuild.ts precompressed (Orbcraft
// vercelBrotliRoutes; the extensions here and the files it compresses are the same three). Both directories hold only
// hashed or content-addressed names, so they are immutable; index.html and the page paths are not cached.
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {vercelBrotliRoutes} from '@dajiaohuang/orbcraft/bundler'

export const BROTLI_EXTENSIONS = ['js', 'css', 'json'] as const
const assets = vercelBrotliRoutes({path: '/assets', extensions: BROTLI_EXTENSIONS})
const content = vercelBrotliRoutes({path: '/content', extensions: BROTLI_EXTENSIONS})
const pages = ['/facilities', '/entries', '/ledger', '/credits', '/e/:id']
const config = {
  $schema: 'https://openapi.vercel.sh/vercel.json',
  framework: 'vite',
  installCommand: 'bun install --frozen-lockfile',
  buildCommand: 'bun run build',
  rewrites: [...assets.rewrites, ...content.rewrites, ...pages.map(source => ({source, destination: '/index.html'}))],
  headers: [
    ...assets.headers, ...content.headers,
    {source: '/', headers: [{key: 'Cache-Control', value: 'no-cache'}]},
    {source: '/index.html', headers: [{key: 'Cache-Control', value: 'no-cache'}]},
    ...pages.map(source => ({source, headers: [{key: 'Cache-Control', value: 'no-cache'}]})),
    {source: '/(.*)', headers: [{key: 'X-Content-Type-Options', value: 'nosniff'}, {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'}]},
  ],
}
if (import.meta.main) writeFileSync(join(import.meta.dir, '..', 'vercel.json'), JSON.stringify(config, null, 2) + '\n')
