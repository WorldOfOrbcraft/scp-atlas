// splitModules builds d3 from a module per group of declarations, so a chunk loaded on demand carries only the d3
// it uses; copySharedChunks copies small chunks shared only by lazy chunks into them; firstScreenGuard fails the
// build when a module that only import() reaches lands in the shell's chunks (Orbcraft /bundler). The encoded maps
// (.bin) are precompressed with Brotli after the build (orbcraft-site precompress, site.config.mjs).
import {copySharedChunks, firstScreenGuard, splitModules} from '@dajiaohuang/orbcraft/bundler'
import {defineConfig} from 'vite'

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard()],
  build: {target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 600, manifest: true},
})
