// splitModules builds d3 from a module per group of declarations, so a chunk loaded on demand carries only the d3
// it uses; copySharedChunks copies small chunks shared only by lazy chunks into them; firstScreenGuard fails the
// build when a module that only import() reaches lands in the shell's chunks (Orbcraft /bundler).
// The encoded maps (.bin) are stored gzipped: hosts compress text types only. src/data/load.ts inflates them.
import {gzipSync} from 'node:zlib'
import {copySharedChunks, firstScreenGuard, splitModules} from '@dajiaohuang/orbcraft/bundler'
import {defineConfig, type Plugin} from 'vite'

function gzipBinaryAssets(): Plugin {
  return {
    name: 'scp-gzip-binary-assets',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type === 'asset' && item.fileName.endsWith('.bin')) item.source = gzipSync(item.source, {level: 9})
      }
    },
  }
}

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard(), gzipBinaryAssets()],
  build: {target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 600, manifest: true},
})
