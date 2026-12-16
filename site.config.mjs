// The site kit's configuration (orbcraft 0.20.0, `@dajiaohuang/orbcraft/site`):
//   orbcraft-site vercel [--check]   write vercel.json from this file (or fail when it differs)
//   orbcraft-site precompress        Brotli 11 copies of /assets and /content, with exactly the extensions vercel.json routes
//   orbcraft-site check              vercel.json against the build, .vercelignore, docs/licensing.md
//   orbcraft-site serve | smoke      serve the build as vercel.json says; open every route in a browser
//   orbcraft-site size               reports the home page's first screen (entry, map page and their imports, Vite's
//                                    manifest); a report only, no budget (Orbcraft 0.25)
// Both folders hold only hashed (Vite) or content-addressed (sha-256 in the name) files, so both are immutable. The
// encoded maps (.bin) are Brotli'd with the rest: 29 KB less than gzip -9 for the countries.
import { defineSite, PRECOMPRESS_DATA_EXTENSIONS, PRECOMPRESS_EXTENSIONS } from '@dajiaohuang/orbcraft/site'

const PAGES = ['/facilities', '/entries', '/ledger', '/credits', '/e/:id']

const mapDrawn = page => page.waitForFunction(() => performance.getEntriesByName('map-drawn').length > 0, null, { timeout: 20000 })
const fail = what => { throw Error(what) }

/** Every page carries the licence notice in its footer. */
const licenceNotice = {
  name: 'licence-notice',
  async run(page) {
    const footer = await page.locator('footer').textContent()
    return footer?.includes('CC BY-SA 3.0') ? [] : ['footer lacks the CC BY-SA 3.0 notice']
  },
}

export default defineSite({
  routes: ['/', '/facilities', '/entries', '/ledger', '/credits', '/e/site-11'],
  vercel: {
    buildCommand: 'bun run build',
    precompressed: ['/assets', { path: '/content', hashed: true }],
    extensions: [...PRECOMPRESS_EXTENSIONS, ...PRECOMPRESS_DATA_EXTENSIONS],
    // The encoded maps' -identity fallback is stored gzip-9 and sent with Content-Encoding: gzip (0.20.0).
    gzipFallback: ['bin'],
    data: [],
    spa: PAGES,
    headers: [{ source: '/(.*)', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] }],
  },
  firstScreen: { from: 'manifest', include: ['MapPage'] },
  smoke: {
    context: { locale: 'en-US' },
    checks: [licenceNotice],
    routes: [
      {
        // The map draws countries and markers; the legend keeps setting and measured geography apart; a country can
        // be picked; projections switch, one of them fetched on demand.
        path: '/?lang=en', name: 'map', mark: 'map-drawn', canvas: true, viewports: ['desktop'],
        text: 'Foundation facilities',
        act: async page => {
          await mapDrawn(page)
          if (await page.locator('.legend h2').count() !== 2) fail('legend does not separate setting and measured geography')
          const box = await page.locator('.map-host').boundingBox()
          await page.mouse.click(box.x + box.width * 0.22, box.y + box.height * 0.36)
          await page.waitForFunction(() => /United States/.test(document.querySelector('.pick')?.textContent ?? ''), null, { timeout: 5000 })
          await page.selectOption('.legend select', 'robinson')
          await page.waitForFunction(() => new URL(location.href).searchParams.get('projection') === 'robinson', null, { timeout: 5000 })
          await page.selectOption('.legend select', 'orthographic')
          await page.waitForTimeout(300)
        },
      },
      { path: '/?lang=zh&projection=orthographic', name: 'map-phone', mark: 'map-drawn', canvas: true, viewports: ['phone'] },
      {
        path: '/?lang=en&projection=orthographic', name: 'cornwall-detail', mark: 'map-drawn', canvas: true, viewports: ['desktop', 'phone'],
        act: async page => {
          await page.getByRole('searchbox', {name: 'Find a reference town or city'}).fill('普利茅斯')
          await page.getByRole('button', {name: 'Plymouth', exact: true}).click()
          await page.locator('.pick').getByText('NE_ID 1159135121', {exact: false}).waitFor()
          const canvas = page.locator('.map-host canvas')
          await canvas.scrollIntoViewIfNeeded()
          const box = await canvas.boundingBox()
          await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.2)
          await page.locator('.pick').getByText('Plymouth', {exact: true}).waitFor({state: 'hidden'})
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          await page.locator('.pick').getByText('Plymouth', {exact: true}).waitFor({timeout: 5000})
        },
      },
      // An interrupted map (fetched on demand): countries and markers draw within the lobes.
      { path: '/?lang=en&projection=interrupted-homolosine', name: 'map-goode', mark: 'map-drawn', canvas: true, viewports: ['desktop'] },
      { path: '/facilities', name: 'facilities', text: 'Site-11' },
      { path: '/e/site-11', name: 'entry', text: 'Lansing', act: async page => {
        const credit = await page.locator('.attribution').first().textContent()
        if (!credit?.includes('revision') || !credit.includes('CC BY-SA')) fail('entry does not credit its page with revision and licence')
      } },
      { path: '/credits', name: 'credits', text: 'Foundation Facilities' },
      { path: '/ledger', name: 'ledger', selector: 'main h1' },
      { path: '/entries', name: 'entries', text: 'Entries', act: async page => {
        // Search, then the language switch.
        await page.fill('.search input', 'Lansing')
        await page.waitForFunction(() => [...document.querySelectorAll('.hits button')].some(b => b.textContent?.includes('Site-11')), null, { timeout: 10000 })
        await page.click('.oc-language')
        await page.waitForFunction(() => document.querySelector('footer')?.textContent?.includes('非官方'), null, { timeout: 5000 })
      } },
    ],
  },
})
